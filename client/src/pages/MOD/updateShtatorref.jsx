import React, { useState, useEffect } from 'react';

const ShowShtatorrefs = () => {
  const [shtatorrefs, setShtatorrefs] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedShtatorref, setSelectedShtatorref] = useState(null);
  const [ShtatorrefName, setShtatorrefName] = useState('');
  const [ShtatorrefStartDate, setShtatorrefStartDate] = useState('');

  // Function to fetch Shtatorrefs
  const fetchShtatorrefs = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/shtatorref');
      const data = await response.json();
      setShtatorrefs(data);
      console.log('Fetched Shtatorrefs:', data); // Debugging line
    } catch (error) {
      console.error('Error fetching Shtatorrefs:', error);
    }
  };

  useEffect(() => {
    fetchShtatorrefs(); // Initial fetch on component mount
  }, []);

  // Open modal with selected Shtatorref data
  const handleEditClick = (shtatorref) => {
    setSelectedShtatorref(shtatorref);
    setShtatorrefName(shtatorref.ShtatorrefName);
    setShtatorrefStartDate(shtatorref.ShtatorrefStartDate.split('T')[0]); // Assuming the date is in ISO format
    setShowModal(true);
  };

  // Handle form submission in modal
  const handleSubmit = async (e) => {
    e.preventDefault();

    const updatedData = {
      ShtatorrefName,
      ShtatorrefStartDate,
    };

    try {
      const response = await fetch(`http://localhost:5000/api/shtatorref/${selectedShtatorref.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedData),
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const result = await response.json();
      console.log('Shtatorref updated successfully:', result);

      // Trigger a full page reload to simulate Ctrl+R
      window.location.reload(); // This reloads the page to show updated data
    } catch (error) {
      console.error('There was a problem with the fetch operation:', error);
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">Shtatorrefs</h1>
      {shtatorrefs.length === 0 ? (
        <p>No Shtatorrefs found.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {shtatorrefs.map((shtatorref) => (
            <li key={shtatorref.id} className="flex justify-between items-center p-2 border rounded">
              <span>
                {shtatorref.ShtatorrefName} - {shtatorref.ShtatorrefStartDate}
              </span>
              <button
                onClick={() => handleEditClick(shtatorref)}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Modal for editing Shtatorref */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg w-96 p-4">
            <h2 className="text-xl font-bold mb-4">Edit Shtatorref</h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block mb-2">
                  Shtatorref Name:
                  <input
                    type="text"
                    value={ShtatorrefName}
                    onChange={(e) => setShtatorrefName(e.target.value)}
                    required
                    className="mt-1 p-2 border rounded w-full"
                  />
                </label>
              </div>
              <div className="mb-4">
                <label className="block mb-2">
                  Start Date:
                  <input
                    type="date"
                    value={ShtatorrefStartDate}
                    onChange={(e) => setShtatorrefStartDate(e.target.value)}
                    required
                    className="mt-1 p-2 border rounded w-full"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="bg-blue-500 text-white px-4 py-1 rounded mr-2"
                >
                  Update Shtatorref
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-gray-300 text-gray-700 px-4 py-1 rounded"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShowShtatorrefs;
