import React, { useState, useEffect } from 'react';

const InsertShtatorref = () => {
  const [shtator, setshtator] = useState([]);
  const [selectedShtator, setselectedShtator] = useState('');
  const [ShtatorrefName, setShtatorrefName] = useState('');
  const [ShtatorrefStartDate, setShtatorrefStartDate] = useState(''); // string for date

  useEffect(() => {
    const fetchshtator = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtator');
        const data = await response.json();
        setshtator(data);
      } catch (error) {
        console.error('Error fetching shtator:', error);
      }
    };

    fetchshtator();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const expeditionData = {
      ShtatorrefName: ShtatorrefName,
      ShtatorrefStartDate: ShtatorrefStartDate, // will be sent as a date string
      shtatorId: selectedShtator
    };

    try {
      const response = await fetch('http://localhost:5000/api/shtatorref', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(expeditionData)
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const result = await response.json();
      console.log('Expedition added successfully:', result);
    } catch (error) {
      console.error('There was a problem with the fetch operation:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label>
          Shtator:
          <select value={selectedShtator} onChange={(e) => setselectedShtator(e.target.value)} required>
            <option value="" disabled>Select an shtator</option>
            {shtator.map((shtator) => (
              <option key={shtator.id} value={shtator.id}>
                {shtator.shtatorFullName}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <label>
          ShtatorrefName:
          <input type="text" value={ShtatorrefName} onChange={(e) => setShtatorrefName(e.target.value)} required />
        </label>
      </div>
      <div>
        <label>
          Start Date:
          <input
            type="date"
            value={ShtatorrefStartDate}
            onChange={(e) => setShtatorrefStartDate(e.target.value)}
            required
          />
        </label>
      </div>
      <button type="submit">Insert Shtatorref</button>
    </form>
  );
};

export default InsertShtatorref;
