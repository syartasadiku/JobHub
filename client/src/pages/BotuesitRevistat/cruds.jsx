import React, { useState, useEffect } from 'react';

const BotuesitAndRevistat = () => {
  const [botuesis, setBotuesis] = useState([]); // Publishers
  const [revistas, setRevistas] = useState([]); // Magazines
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState(''); // 'botuesi' or 'revista'
  const [selectedEntity, setSelectedEntity] = useState(null); // Either Botuesi or Revista
  const [entityName, setEntityName] = useState('');
  const [location, setLocation] = useState(''); // For Botuesi
  const [issueNumber, setIssueNumber] = useState(''); // For Revista
  const [selectedBotuesiId, setSelectedBotuesiId] = useState(null); // For linking Revista to Botuesi

  useEffect(() => {
    fetchBotuesis();
    fetchRevistas();
  }, []);
  
  const fetchBotuesis = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/botuesis');
      const data = await response.json();
      setBotuesis(data);
    } catch (error) {
      console.error('Error fetching botuesis:', error);
    }
  };

  const fetchRevistas = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/revistas');
      const data = await response.json();
      setRevistas(data);
    } catch (error) {
      console.error('Error fetching revistas:', error);
    }
  };

  const handleEditClick = (entity, mode) => {
    setModalMode(mode);
    setSelectedEntity(entity);
    if (mode === 'botuesi') {
      setEntityName(entity.PublisherName);
      setLocation(entity.Location);
    } else {
      setEntityName(entity.MagazineName);
      setIssueNumber(entity.IssueNumber);
      setSelectedBotuesiId(entity.BotuesisId); // Set the linked Botuesi
    }
    setShowModal(true);
  };

  const handleDelete = async (entity, type) => {
    const url = type === 'botuesi'
      ? `http://localhost:5000/api/botuesis/${entity.id}`
      : `http://localhost:5000/api/revistas/${entity.id}`;

    try {
      const response = await fetch(url, { method: 'DELETE' });
      if (!response.ok) throw new Error('Error deleting entity');

      fetchBotuesis();
      fetchRevistas();
    } catch (error) {
      console.error('Error deleting entity:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const updatedData = {
      PublisherName: modalMode === 'botuesi' ? entityName : undefined,
      Location: modalMode === 'botuesi' ? location : undefined,
      MagazineName: modalMode === 'revista' ? entityName : undefined,
      IssueNumber: modalMode === 'revista' ? issueNumber : undefined,
      BotuesisId: modalMode === 'revista' ? selectedBotuesiId : undefined, // Include BotuesisId for Revista
    };

    const isUpdate = selectedEntity && selectedEntity.id;

    const url = isUpdate
      ? modalMode === 'botuesi'
        ? `http://localhost:5000/api/botuesis/${selectedEntity.id}`
        : `http://localhost:5000/api/revistas/${selectedEntity.id}`
      : modalMode === 'botuesi'
        ? 'http://localhost:5000/api/botuesis'
        : 'http://localhost:5000/api/revistas';

    const method = isUpdate ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedData),
      });

      if (!response.ok) throw new Error('Network response was not ok');
      fetchBotuesis();
      fetchRevistas();
      setShowModal(false); // Close modal
    } catch (error) {
      console.error('Error saving data:', error);
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">Botuesit and Revistat</h1>
      
      {/* Botuesit Section */}
      <h2 className="text-xl mt-4 font-semibold">Botuesit (Publishers)</h2>
      <button
        onClick={() => handleEditClick({}, 'botuesi')}
        className="bg-green-500 text-white px-4 py-1 rounded mt-2"
      >
        Add New Botuesi
      </button>
      <ul className="mt-4 space-y-2">
        {botuesis.map((botuesi) => (
          <li key={botuesi.id} className="flex justify-between items-center p-2 border rounded">
            <span>
              ID: {botuesi.id} - Name: {botuesi.PublisherName} - Location: {botuesi.Location}
            </span>
            <div>
              <button
                onClick={() => handleEditClick(botuesi, 'botuesi')}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(botuesi, 'botuesi')}
                className="ml-2 bg-red-500 text-white px-4 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Revistat Section */}
      <h2 className="text-xl mt-6 font-semibold">Revistat (Magazines)</h2>
      <button
        onClick={() => handleEditClick({}, 'revista')}
        className="bg-green-500 text-white px-4 py-1 rounded mt-2"
      >
        Add New Revista
      </button>
      <ul className="mt-4 space-y-2">
        {revistas.map((revista) => (
          <li key={revista.id} className="flex justify-between items-center p-2 border rounded">
            <span>
              ID: {revista.id} - Name: {revista.MagazineName} - Issue Number: {revista.IssueNumber} - (Botuesi ID: {revista.BotuesisId})
            </span>
            <div>
              <button
                onClick={() => handleEditClick(revista, 'revista')}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(revista, 'revista')}
                className="ml-2 bg-red-500 text-white px-4 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Modal for Insert/Update */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg w-96 p-4">
            <h2 className="text-xl font-bold mb-4">
              {modalMode === 'botuesi' ? (selectedEntity ? 'Edit Botuesi' : 'Add New Botuesi') : (selectedEntity ? 'Edit Revista' : 'Add New Revista')}
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">
                  {modalMode === 'botuesi' ? 'Publisher Name' : 'Magazine Name'}
                </label>
                <input
                  type="text"
                  value={entityName}
                  onChange={(e) => setEntityName(e.target.value)}
                  required
                  className="border p-2 rounded w-full"
                />
              </div>

              {modalMode === 'botuesi' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                    className="border p-2 rounded w-full"
                  />
                </div>
              )}

              {modalMode === 'revista' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Issue Number</label>
                    <input
                      type="number"
                      value={issueNumber}
                      onChange={(e) => setIssueNumber(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    />
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Select Botuesi</label>
                    <select
                      value={selectedBotuesiId}
                      onChange={(e) => setSelectedBotuesiId(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    >
                      <option value="">Select Publisher</option>
                      {botuesis.map((botuesi) => (
                        <option key={botuesi.id} value={botuesi.id}>
                          {botuesi.PublisherName}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-gray-500 text-white px-4 py-2 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-green-500 text-white px-4 py-2 rounded"
                >
                  {selectedEntity ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BotuesitAndRevistat;
